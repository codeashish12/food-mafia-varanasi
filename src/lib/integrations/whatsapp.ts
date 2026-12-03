import "server-only";
import { WhatsAppMessageLogRecord } from "@/types/restaurant";
import {
  claimWhatsAppMessage,
  clearWhatsAppOptOut,
  getOrderByCode,
  getRestaurantSettings,
  getWhatsAppMessageLogByDedupeKey,
  getWhatsAppMessageLogById,
  hasActiveWhatsAppSession,
  isWhatsAppPhoneOptedOut,
  listPendingRetryableWhatsAppLogs,
  requeueWhatsAppMessage,
  updateWhatsAppMessageLog,
} from "@/lib/data-store";
import { generateOrderInvoicePdf } from "@/lib/invoice/generate-pdf";
import { normalizeIndianWhatsAppPhone } from "@/lib/integrations/whatsapp-phone";
import { isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { OrderRecord, OrderStatus, RestaurantSettings } from "@/types/restaurant";
import {
  buildSignedInvoiceUrl,
  getTwilioWhatsAppConfig,
  sendTwilioWhatsAppMessage,
  TwilioWhatsAppError,
} from "@/lib/integrations/twilio-whatsapp";

type WhatsAppEnvironment = "test" | "production";

type WhatsAppConfig = {
  accessToken: string;
  phoneNumberId: string;
  graphApiVersion: string;
  templateLanguage: string;
  orderConfirmationTemplate: string;
  orderStatusTemplate: string;
  environment: WhatsAppEnvironment;
  testRecipient?: string;
};

export class WhatsAppIntegrationError extends Error {
  readonly diagnostic: string;
  readonly retryable: boolean;

  constructor(diagnostic: string, retryable = true) {
    super(diagnostic);
    this.name = "WhatsAppIntegrationError";
    this.diagnostic = diagnostic;
    this.retryable = retryable;
  }
}

const STATUS_TEXT: Partial<
  Record<WhatsAppMessageLogRecord["eventType"], string>
> = {
  order_accepted: "accepted",
  order_preparing: "being prepared",
  order_packed: "packed and ready",
  order_takeaway_ready: "ready for pickup",
  order_out_for_delivery: "out for delivery",
  order_delivered: "delivered",
  order_cancelled: "cancelled",
};

function statusEventType(
  order: OrderRecord,
  status: OrderStatus
): WhatsAppMessageLogRecord["eventType"] | undefined {
  switch (status) {
    case "accepted":
      return "order_accepted";
    case "preparing":
      return "order_preparing";
    case "packed_ready":
      return order.orderType === "takeaway"
        ? "order_takeaway_ready"
        : "order_packed";
    case "out_for_delivery":
      return "order_out_for_delivery";
    case "delivered":
      return "order_delivered";
    case "cancelled":
      return "order_cancelled";
    default:
      return undefined;
  }
}

function configuredEnvironment(): WhatsAppEnvironment {
  return (
    process.env.WHATSAPP_ENVIRONMENT?.trim().toLowerCase() === "production" ||
    process.env.VERCEL_ENV?.trim().toLowerCase() === "production"
  )
    ? "production"
    : "test";
}

function getWhatsAppConfig(): WhatsAppConfig {
  const environment = configuredEnvironment();
  const deploymentEnvironment = process.env.VERCEL_ENV?.trim().toLowerCase();
  const configuredMode = process.env.WHATSAPP_ENVIRONMENT?.trim().toLowerCase();

  if (configuredMode !== environment) {
    throw new WhatsAppIntegrationError("WHATSAPP_ENVIRONMENT_INVALID");
  }
  if (
    (deploymentEnvironment === "production" && environment !== "production") ||
    (deploymentEnvironment !== "production" && environment !== "test")
  ) {
    throw new WhatsAppIntegrationError("WHATSAPP_DEPLOYMENT_ENVIRONMENT_MISMATCH");
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const graphApiVersion = process.env.WHATSAPP_GRAPH_API_VERSION?.trim();
  const orderConfirmationTemplate = process.env
    .WHATSAPP_TEMPLATE_ORDER_CONFIRMATION?.trim();
  const orderStatusTemplate = process.env.WHATSAPP_TEMPLATE_ORDER_STATUS?.trim();
  const templateLanguage =
    process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en_US";
  const rawTestRecipient = process.env.WHATSAPP_TEST_RECIPIENT?.trim();

  if (
    !accessToken ||
    !phoneNumberId ||
    !/^\d+$/.test(phoneNumberId) ||
    !graphApiVersion ||
    !/^v\d+\.\d+$/.test(graphApiVersion) ||
    !orderConfirmationTemplate ||
    !orderStatusTemplate ||
    !/^[a-z0-9_]+$/i.test(orderConfirmationTemplate) ||
    !/^[a-z0-9_]+$/i.test(orderStatusTemplate) ||
    !/^[a-z]{2}(_[A-Z]{2})?$/.test(templateLanguage)
  ) {
    throw new WhatsAppIntegrationError("WHATSAPP_CONFIGURATION_INCOMPLETE");
  }
  if (environment === "test" && (!rawTestRecipient || !normalizeIndianWhatsAppPhone(rawTestRecipient))) {
    throw new WhatsAppIntegrationError("WHATSAPP_TEST_RECIPIENT_INVALID");
  }
  if (process.env.VERCEL && !isSupabaseAdminConfigured()) {
    throw new WhatsAppIntegrationError("WHATSAPP_DURABLE_STORAGE_REQUIRED");
  }

  return {
    accessToken,
    phoneNumberId,
    graphApiVersion,
    templateLanguage,
    orderConfirmationTemplate,
    orderStatusTemplate,
    environment,
    testRecipient: rawTestRecipient
      ? normalizeIndianWhatsAppPhone(rawTestRecipient) ?? undefined
      : undefined,
  };
}

function apiUrl(config: WhatsAppConfig, endpoint: string): string {
  return `https://graph.facebook.com/${config.graphApiVersion}/${endpoint}`;
}

async function metaRequest(
  config: WhatsAppConfig,
  endpoint: string,
  init: RequestInit
): Promise<Record<string, unknown>> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${config.accessToken}`);
  const response = await fetch(apiUrl(config, endpoint), {
    ...init,
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  let payload: Record<string, unknown> = {};
  try {
    payload = (await response.json()) as Record<string, unknown>;
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const metaError = payload.error as
      | { code?: number; error_subcode?: number }
      | undefined;
    const code = Number.isFinite(metaError?.code) ? metaError?.code : response.status;
    const subcode = Number.isFinite(metaError?.error_subcode)
      ? `_${metaError?.error_subcode}`
      : "";
    throw new WhatsAppIntegrationError(
      `META_API_REJECTED_${response.status}_${code}${subcode}`,
      response.status >= 500 || response.status === 429 || response.status === 408
    );
  }
  return payload;
}

async function uploadInvoice(
  config: WhatsAppConfig,
  order: OrderRecord,
  settings: RestaurantSettings
): Promise<{ mediaId: string; filename: string }> {
  const invoice = await generateOrderInvoicePdf(order, settings);
  const form = new FormData();
  form.set("messaging_product", "whatsapp");
  form.set("type", "application/pdf");
  form.set(
    "file",
    new Blob([new Uint8Array(invoice.bytes)], { type: "application/pdf" }),
    invoice.filename
  );
  const payload = await metaRequest(
    config,
    `${config.phoneNumberId}/media`,
    { method: "POST", body: form }
  );
  const mediaId =
    typeof payload.id === "string" ? payload.id : "";
  if (!mediaId) {
    throw new WhatsAppIntegrationError("META_MEDIA_ID_MISSING", true);
  }
  return { mediaId, filename: invoice.filename };
}

async function sendTemplate(
  config: WhatsAppConfig,
  recipient: string,
  templateName: string,
  components: Record<string, unknown>[]
): Promise<string> {
  const payload = await metaRequest(
    config,
    `${config.phoneNumberId}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "template",
        template: {
          name: templateName,
          language: { code: config.templateLanguage },
          components,
        },
      }),
    }
  );
  const messages = Array.isArray(payload.messages) ? payload.messages : [];
  const messageId =
    messages[0] && typeof messages[0].id === "string" ? messages[0].id : "";
  if (!messageId) {
    throw new WhatsAppIntegrationError("META_MESSAGE_ID_MISSING", false);
  }
  return messageId;
}

function formatAmount(amount: number): string {
  return `INR ${Math.round(amount).toLocaleString("en-IN")}`;
}

function trackingUrl(orderCode: string): string {
  const vercelHost =
    process.env.VERCEL_BRANCH_URL?.trim() || process.env.VERCEL_URL?.trim();
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.WHATSAPP_PUBLIC_BASE_URL?.trim() ||
    (vercelHost ? `https://${vercelHost}` : "");
  if (!siteUrl) throw new WhatsAppIntegrationError("SITE_URL_NOT_CONFIGURED");
  try {
    return new URL(`/track/${encodeURIComponent(orderCode)}`, siteUrl).toString();
  } catch {
    throw new WhatsAppIntegrationError("SITE_URL_INVALID");
  }
}

function skipReason(order: OrderRecord): string | null {
  if (!order.whatsappOptIn) return "CUSTOMER_DID_NOT_OPT_IN";
  return null;
}

const RETRY_BACKOFF_MS = [1500, 5000, 15000] as const;

const globalForWhatsApp = globalThis as unknown as {
  __foodMafiaWhatsAppRetryTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

function getRetryTimerMap(): Map<string, ReturnType<typeof setTimeout>> {
  if (!globalForWhatsApp.__foodMafiaWhatsAppRetryTimers) {
    globalForWhatsApp.__foodMafiaWhatsAppRetryTimers = new Map();
  }
  return globalForWhatsApp.__foodMafiaWhatsAppRetryTimers;
}

export function isTwilioSessionBlockedFailure(reason?: string): boolean {
  return (
    reason === "TWILIO_24_HOUR_SESSION_WINDOW_CLOSED" ||
    reason === "TWILIO_DELIVERY_FAILED_63015" ||
    reason === "TWILIO_DELIVERY_FAILED_63016"
  );
}

export function scheduleWhatsAppRetry(
  logId: string,
  currentRetryCount: number,
  delayOverrideMs?: number
): boolean {
  if (currentRetryCount >= 3) return false;
  const timers = getRetryTimerMap();
  if (timers.has(logId)) return false;

  const delayMs =
    delayOverrideMs ??
    RETRY_BACKOFF_MS[Math.min(Math.max(currentRetryCount, 0), RETRY_BACKOFF_MS.length - 1)] ??
    15000;
  const timer = setTimeout(() => {
    timers.delete(logId);
    void retryWhatsAppNotification(logId).catch((error) => {
      console.error("Scheduled WhatsApp retry failed", {
        stage: "scheduled_retry",
        logId,
        errorType: error instanceof Error ? error.name : typeof error,
      });
    });
  }, delayMs);
  timer.unref?.();
  timers.set(logId, timer);
  return true;
}

export function notifyTwilioDeliveryStatusUpdated(
  updatedLog: WhatsAppMessageLogRecord | null
): void {
  if (!updatedLog) return;
  if (
    updatedLog.status === "failed" &&
    updatedLog.retryable &&
    updatedLog.retryCount < 3 &&
    !isTwilioSessionBlockedFailure(updatedLog.failureReason)
  ) {
    scheduleWhatsAppRetry(updatedLog.id, updatedLog.retryCount);
  }
}

function selectedProvider(settings: RestaurantSettings): "meta" | "twilio" {
  return settings.whatsappProvider ??
    (process.env.WHATSAPP_PROVIDER?.trim().toLowerCase() === "twilio"
      ? "twilio"
      : "meta");
}

function twilioInvoiceMessage(order: OrderRecord): string {
  const paymentStatus =
    order.paymentMode === "test" || order.isTestOrder
      ? "PAID (TEST MODE)"
      : "PAID";
  return [
    "🍔 *FOOD MAFIA*",
    "",
    "Thank you for ordering with Food Mafia!",
    "",
    `Dear ${order.customerName},`,
    "",
    "Your order has been successfully placed.",
    "",
    `Order ID: ${order.orderCode}`,
    `Invoice ID: ${order.invoiceNumber}`,
    `Total Amount: ₹${Math.round(order.totalInr).toLocaleString("en-IN")}`,
    `Payment Status: ${paymentStatus}`,
    "",
    "Your order invoice is attached.",
    "",
    "Thank you for choosing Food Mafia!",
    "We look forward to serving you again.",
  ].join("\n");
}

function statusLabelForOrder(
  eventType: WhatsAppMessageLogRecord["eventType"],
  orderType: OrderRecord["orderType"]
): string {
  if (eventType === "order_delivered") {
    if (orderType === "takeaway") return "picked up";
    if (orderType === "dine_in") return "served";
  }
  return STATUS_TEXT[eventType] ?? "updated";
}

async function dispatchTwilioMessage(
  order: OrderRecord,
  eventType: WhatsAppMessageLogRecord["eventType"],
  recipient: string,
  log: WhatsAppMessageLogRecord
): Promise<{ status: WhatsAppMessageLogRecord["status"]; retryable: boolean; failureReason?: string }> {
  const config = getTwilioWhatsAppConfig();
  if (recipient !== config.testRecipient) {
    throw new TwilioWhatsAppError("TWILIO_RECIPIENT_NOT_ALLOWLISTED", false);
  }
  let sessionOpen: boolean;
  try {
    sessionOpen = await hasActiveWhatsAppSession(recipient);
  } catch {
    throw new TwilioWhatsAppError("TWILIO_SESSION_STORE_UNAVAILABLE", false);
  }
  if (!sessionOpen) {
    await updateWhatsAppMessageLog(log.id, {
      status: "failed",
      retryable: true,
      failureReason: "TWILIO_24_HOUR_SESSION_WINDOW_CLOSED",
    });
    return {
      status: "failed",
      retryable: true,
      failureReason: "TWILIO_24_HOUR_SESSION_WINDOW_CLOSED",
    };
  }

  const isInvoice = eventType === "order_confirmation";
  const result = await sendTwilioWhatsAppMessage({
    to: recipient,
    body: isInvoice
      ? twilioInvoiceMessage(order)
      : `FOOD MAFIA: Order ${order.orderCode} is now ${statusLabelForOrder(
          eventType,
          order.orderType
        )}. Thank you.`,
    ...(isInvoice ? { mediaUrl: buildSignedInvoiceUrl(order.orderCode) } : {}),
  });
  await updateWhatsAppMessageLog(log.id, {
    status: result.status,
    retryable: result.status === "failed",
    providerMessageId: result.sid,
  });
  return {
    status: result.status,
    retryable: result.status === "failed",
  };
}

async function dispatchTemplate(
  order: OrderRecord,
  settings: RestaurantSettings,
  eventType: WhatsAppMessageLogRecord["eventType"],
  retryLog?: WhatsAppMessageLogRecord,
  dedupeKeyOverride?: string
): Promise<WhatsAppMessageLogRecord["status"] | "duplicate" | "error"> {
  const environment = configuredEnvironment();
  const provider = selectedProvider(settings);
  const dedupeKey = dedupeKeyOverride ?? `${order.orderCode}:${eventType}`;
  let log: WhatsAppMessageLogRecord | null = retryLog ?? null;
  let stage = "notification_claim";

  try {
    const skip = skipReason(order);
    const normalizedPhone = normalizeIndianWhatsAppPhone(order.customerPhone);
    if (!log) {
      log = await claimWhatsAppMessage({
        orderCode: order.orderCode,
        eventType,
        provider,
        environment,
        dedupeKey,
        templateName:
          eventType === "order_confirmation"
            ? process.env.WHATSAPP_TEMPLATE_ORDER_CONFIRMATION?.trim()
            : process.env.WHATSAPP_TEMPLATE_ORDER_STATUS?.trim(),
        recipientPhone: skip ? undefined : normalizedPhone ?? undefined,
      });
    }
    if (!log) {
      if (!dedupeKeyOverride) {
        const existing = await getWhatsAppMessageLogByDedupeKey(
          environment,
          dedupeKey
        );
        if (
          existing &&
          existing.retryable &&
          existing.retryCount < 3 &&
          (existing.status === "failed" || existing.status === "skipped")
        ) {
          const retryResult = await retryWhatsAppNotification(existing.id);
          return retryResult.ok ? retryResult.finalStatus : existing.status;
        }
      }
      return "duplicate";
    }

    if (skip) {
      await updateWhatsAppMessageLog(log.id, {
        status: "skipped",
        retryable: false,
        failureReason: skip,
      });
      return "skipped";
    }
    if (!settings.whatsappCloudApiEnabled) {
      await updateWhatsAppMessageLog(log.id, {
        status: "skipped",
        retryable: true,
        failureReason: "WHATSAPP_NOT_ENABLED_IN_ADMIN_SETTINGS",
      });
      return "skipped";
    }
    if (
      environment === "production" &&
      process.env.WHATSAPP_PRODUCTION_ENABLED?.trim().toLowerCase() !== "true"
    ) {
      await updateWhatsAppMessageLog(log.id, {
        status: "skipped",
        retryable: false,
        failureReason: "WHATSAPP_PRODUCTION_NOT_EXPLICITLY_ENABLED",
      });
      return "skipped";
    }
    if (
      eventType === "order_confirmation" &&
      (order.paymentStatus !== "paid" || !order.razorpaySignatureVerified)
    ) {
      await updateWhatsAppMessageLog(log.id, {
        status: "skipped",
        retryable: false,
        failureReason: "PAYMENT_NOT_VERIFIED",
      });
      return "skipped";
    }

    const recipient = normalizedPhone;
    if (!recipient) throw new WhatsAppIntegrationError("CUSTOMER_PHONE_INVALID", false);
    if (await isWhatsAppPhoneOptedOut(recipient)) {
      await updateWhatsAppMessageLog(log.id, {
        status: "skipped",
        retryable: false,
        failureReason: "CUSTOMER_OPTED_OUT",
      });
      return "skipped";
    }
    if (provider === "twilio") {
      stage = "twilio_configuration";
      if (!(order.isTestOrder || order.paymentMode === "test")) {
        await updateWhatsAppMessageLog(log.id, {
          status: "skipped",
          retryable: false,
          failureReason: "TWILIO_TEST_ORDER_REQUIRED",
        });
        return "skipped";
      }
      const outcome = await dispatchTwilioMessage(order, eventType, recipient, log);
      if (
        outcome.status === "failed" &&
        outcome.retryable &&
        log.retryCount < 3 &&
        !isTwilioSessionBlockedFailure(outcome.failureReason)
      ) {
        scheduleWhatsAppRetry(log.id, log.retryCount);
      }
      return outcome.status;
    }

    stage = "configuration";
    const config = getWhatsAppConfig();
    if (
      config.environment === "test" &&
      (!order.isTestOrder ||
        recipient !== config.testRecipient)
    ) {
      await updateWhatsAppMessageLog(log.id, {
        status: "skipped",
        retryable: false,
        failureReason: "TEST_ORDER_MUST_USE_ALLOWLISTED_RECIPIENT",
      });
      return "skipped";
    }
    stage = eventType === "order_confirmation" ? "invoice_upload" : "template_send";
    let messageId: string;
    let templateName: string;
    if (eventType === "order_confirmation") {
      const { mediaId, filename } = await uploadInvoice(config, order, settings);
      templateName = config.orderConfirmationTemplate;
      stage = "template_send";
      messageId = await sendTemplate(config, recipient, templateName, [
        {
          type: "header",
          parameters: [
            {
              type: "document",
              document: { id: mediaId, filename },
            },
          ],
        },
        {
          type: "body",
          parameters: [
            { type: "text", text: order.customerName },
            { type: "text", text: order.orderCode },
            { type: "text", text: formatAmount(order.totalInr) },
            {
              type: "text",
              text:
                order.paymentMode === "test" || order.isTestOrder
                  ? "TEST PAID - NOT A LIVE PAYMENT"
                  : "PAID",
            },
            { type: "text", text: order.invoiceNumber },
            { type: "text", text: trackingUrl(order.orderCode) },
          ],
        },
      ]);
    } else {
      templateName = config.orderStatusTemplate;
      messageId = await sendTemplate(config, recipient, templateName, [
        {
          type: "body",
          parameters: [
            { type: "text", text: order.orderCode },
            { type: "text", text: STATUS_TEXT[eventType] ?? "updated" },
            { type: "text", text: trackingUrl(order.orderCode) },
          ],
        },
      ]);
    }

    await updateWhatsAppMessageLog(log.id, {
      status: "sent",
      retryable: false,
      providerMessageId: messageId,
    });
    return "sent";
  } catch (error) {
    const diagnostic =
      error instanceof WhatsAppIntegrationError
        ? error.diagnostic
        : error instanceof TwilioWhatsAppError
          ? error.diagnostic
          : "WHATSAPP_INTERNAL_ERROR";
    const isRetryable =
      (error instanceof WhatsAppIntegrationError ||
        error instanceof TwilioWhatsAppError) &&
      error.retryable;
    if (log) {
      try {
        await updateWhatsAppMessageLog(log.id, {
          status: "failed",
          retryable: isRetryable,
          failureReason: diagnostic,
        });
      } catch {
        console.error("WhatsApp notification log update failed", {
          orderCode: order.orderCode,
          eventType,
          stage: "failure_log_update",
        });
      }
      if (
        isRetryable &&
        log.retryCount < 3 &&
        !isTwilioSessionBlockedFailure(diagnostic)
      ) {
        scheduleWhatsAppRetry(log.id, log.retryCount);
      }
    }
    console.error("WhatsApp notification failed", {
      orderCode: order.orderCode,
      eventType,
      stage,
      diagnostic,
      errorType: error instanceof Error ? error.name : typeof error,
    });
    return log ? "failed" : "error";
  }
}

export async function sendVerifiedOrderConfirmation(
  order: OrderRecord,
  settings: RestaurantSettings
): Promise<void> {
  await dispatchTemplate(order, settings, "order_confirmation");
}

export async function sendWhatsAppTestMessage(
  settings: RestaurantSettings,
  requestId: string
): Promise<void> {
  if (!settings.whatsappCloudApiEnabled) {
    throw new WhatsAppIntegrationError("WHATSAPP_NOT_ENABLED_IN_ADMIN_SETTINGS");
  }
  if (selectedProvider(settings) !== "twilio") {
    throw new WhatsAppIntegrationError("TEST_MESSAGE_REQUIRES_TWILIO_PROVIDER");
  }

  const recipient = normalizeIndianWhatsAppPhone(
    process.env.WHATSAPP_TEST_RECIPIENT?.trim() ?? ""
  );
  const orderCode = `TEST-${requestId.slice(0, 8).toUpperCase()}`;
  const log = await claimWhatsAppMessage({
    orderCode,
    eventType: "test_message",
    provider: "twilio",
    environment: "test",
    dedupeKey: `admin-test-message:${requestId}`,
    recipientPhone: recipient ?? undefined,
    templateName: "Twilio Sandbox test",
  });
  if (!log) return;

  try {
    const config = getTwilioWhatsAppConfig();
    if (!recipient || recipient !== config.testRecipient) {
      throw new TwilioWhatsAppError("TWILIO_RECIPIENT_NOT_ALLOWLISTED", false);
    }
    if (await isWhatsAppPhoneOptedOut(recipient)) {
      throw new TwilioWhatsAppError("CUSTOMER_OPTED_OUT", false);
    }
    let sessionOpen: boolean;
    try {
      sessionOpen = await hasActiveWhatsAppSession(recipient);
    } catch {
      throw new TwilioWhatsAppError("TWILIO_SESSION_STORE_UNAVAILABLE", false);
    }
    if (!sessionOpen) {
      await updateWhatsAppMessageLog(log.id, {
        status: "failed",
        retryable: true,
        failureReason: "TWILIO_24_HOUR_SESSION_WINDOW_CLOSED",
      });
      return;
    }
    const result = await sendTwilioWhatsAppMessage({
      to: recipient,
      body: "🍔 *FOOD MAFIA*\n\nThis is a WhatsApp Sandbox test message.",
    });
    await updateWhatsAppMessageLog(log.id, {
      status: result.status,
      providerMessageId: result.sid,
    });
  } catch (error) {
    const diagnostic =
      error instanceof TwilioWhatsAppError
        ? error.diagnostic
        : "WHATSAPP_INTERNAL_ERROR";
    await updateWhatsAppMessageLog(log.id, {
      status: "failed",
      retryable: false,
      failureReason: diagnostic,
    });
    console.error("WhatsApp test message failed", {
      stage: "admin_test_message",
      diagnostic,
    });
  }
}

export async function sendWhatsAppTestInvoice(
  orderCode: string,
  settings: RestaurantSettings,
  requestId: string
): Promise<void> {
  if (configuredEnvironment() !== "test") {
    throw new WhatsAppIntegrationError("TEST_NOTIFICATIONS_DISABLED_IN_PRODUCTION", false);
  }
  const order = await getOrderByCode(orderCode);
  if (!order) throw new WhatsAppIntegrationError("ORDER_NOT_FOUND", false);
  const recipient = normalizeIndianWhatsAppPhone(order.customerPhone);
  if (
    order.paymentStatus !== "paid" ||
    !order.razorpaySignatureVerified ||
    !(order.isTestOrder || order.paymentMode === "test") ||
    !order.whatsappOptIn ||
    !recipient
  ) {
    throw new WhatsAppIntegrationError("TEST_INVOICE_ORDER_NOT_ELIGIBLE", false);
  }
  if (!settings.whatsappCloudApiEnabled) {
    throw new WhatsAppIntegrationError("WHATSAPP_NOT_ENABLED_IN_ADMIN_SETTINGS");
  }
  await dispatchTemplate(
    order,
    settings,
    "order_confirmation",
    undefined,
    `admin-test-invoice:${order.orderCode}:${requestId}`
  );
}

export async function resendWhatsAppInvoice(
  orderCode: string,
  settings: RestaurantSettings,
  requestId: string
): Promise<void> {
  if (configuredEnvironment() !== "test") {
    throw new WhatsAppIntegrationError("TEST_NOTIFICATIONS_DISABLED_IN_PRODUCTION", false);
  }
  const order = await getOrderByCode(orderCode);
  if (!order) throw new WhatsAppIntegrationError("ORDER_NOT_FOUND", false);
  if (
    order.paymentStatus !== "paid" ||
    !order.razorpaySignatureVerified ||
    !(order.isTestOrder || order.paymentMode === "test") ||
    !order.whatsappOptIn
  ) {
    throw new WhatsAppIntegrationError("INVOICE_RESEND_ORDER_NOT_ELIGIBLE", false);
  }
  await dispatchTemplate(
    order,
    settings,
    "order_confirmation",
    undefined,
    `admin-resend-invoice:${order.orderCode}:${requestId}`
  );
}

export async function sendOrderStatusNotification(
  order: OrderRecord,
  settings: RestaurantSettings,
  status: OrderStatus
): Promise<void> {
  const eventType = statusEventType(order, status);
  if (!eventType) return;
  await dispatchTemplate(order, settings, eventType);
}

export type WhatsAppRetryResult =
  | {
      ok: true;
      orderCode: string;
      finalStatus: WhatsAppMessageLogRecord["status"] | "duplicate" | "error";
    }
  | {
      ok: false;
      reason:
        | "not_found"
        | "not_retryable"
        | "wrong_environment"
        | "wrong_provider"
        | "order_not_found"
        | "session_closed"
        | "settings_disabled";
    };

export async function retryWhatsAppNotification(
  logId: string
): Promise<WhatsAppRetryResult> {
  const existing = await getWhatsAppMessageLogById(logId);
  if (!existing) return { ok: false, reason: "not_found" };
  if (existing.environment !== configuredEnvironment()) {
    return { ok: false, reason: "wrong_environment" };
  }
  if (
    !existing.retryable ||
    (existing.status !== "failed" && existing.status !== "skipped") ||
    existing.retryCount >= 3
  ) {
    return { ok: false, reason: "not_retryable" };
  }

  const order = await getOrderByCode(existing.orderCode);
  if (!order) return { ok: false, reason: "order_not_found" };
  const settings = await getRestaurantSettings();
  if (!settings.whatsappCloudApiEnabled) {
    return { ok: false, reason: "settings_disabled" };
  }
  const provider = selectedProvider(settings);
  if (existing.provider !== provider) {
    return { ok: false, reason: "wrong_provider" };
  }

  const recipient =
    existing.recipientPhone ?? normalizeIndianWhatsAppPhone(order.customerPhone);
  if (!order.whatsappOptIn || !recipient || (await isWhatsAppPhoneOptedOut(recipient))) {
    await updateWhatsAppMessageLog(existing.id, {
      status: "skipped",
      retryable: false,
      failureReason: !order.whatsappOptIn
        ? "CUSTOMER_DID_NOT_OPT_IN"
        : !recipient
          ? "CUSTOMER_PHONE_INVALID"
          : "CUSTOMER_OPTED_OUT",
    });
    return { ok: false, reason: "not_retryable" };
  }

  if (provider === "twilio") {
    let sessionOpen = false;
    try {
      sessionOpen = await hasActiveWhatsAppSession(recipient);
    } catch {
      sessionOpen = false;
    }
    if (!sessionOpen) {
      if (!isTwilioSessionBlockedFailure(existing.failureReason)) {
        await updateWhatsAppMessageLog(existing.id, {
          status: "failed",
          retryable: true,
          failureReason: "TWILIO_24_HOUR_SESSION_WINDOW_CLOSED",
        });
      }
      return { ok: false, reason: "session_closed" };
    }
  }

  const timers = getRetryTimerMap();
  const pendingTimer = timers.get(logId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    timers.delete(logId);
  }

  const retryLog = await requeueWhatsAppMessage(logId);
  if (!retryLog) return { ok: false, reason: "not_retryable" };

  const finalStatus = await dispatchTemplate(
    order,
    settings,
    retryLog.eventType,
    retryLog
  );
  return { ok: true, orderCode: order.orderCode, finalStatus };
}

export async function processPendingWhatsAppNotifications(options?: {
  recipientPhone?: string;
  orderCode?: string;
  trigger?: string;
}): Promise<{ attempted: number; sent: number; deferred: number }> {
  const settings = await getRestaurantSettings();
  if (!settings.whatsappCloudApiEnabled) {
    return { attempted: 0, sent: 0, deferred: 0 };
  }

  const environment = configuredEnvironment();
  const provider = selectedProvider(settings);
  const pending = await listPendingRetryableWhatsAppLogs(environment, {
    provider,
    recipientPhone: options?.recipientPhone,
    orderCode: options?.orderCode,
  });
  if (pending.length === 0) {
    return { attempted: 0, sent: 0, deferred: 0 };
  }

  const sessionCache = new Map<string, boolean>();
  const optOutCache = new Map<string, boolean>();
  let attempted = 0;
  let sent = 0;
  let deferred = 0;

  for (const entry of pending) {
    const order = await getOrderByCode(entry.orderCode);
    if (!order || !order.whatsappOptIn) {
      await updateWhatsAppMessageLog(entry.id, {
        status: "skipped",
        retryable: false,
        failureReason: !order ? "ORDER_NOT_FOUND" : "CUSTOMER_DID_NOT_OPT_IN",
      });
      continue;
    }

    const recipient =
      entry.recipientPhone ?? normalizeIndianWhatsAppPhone(order.customerPhone);
    if (!recipient) {
      await updateWhatsAppMessageLog(entry.id, {
        status: "skipped",
        retryable: false,
        failureReason: "CUSTOMER_PHONE_INVALID",
      });
      continue;
    }

    let optedOut = optOutCache.get(recipient);
    if (optedOut === undefined) {
      optedOut = await isWhatsAppPhoneOptedOut(recipient);
      optOutCache.set(recipient, optedOut);
    }
    if (optedOut) {
      await updateWhatsAppMessageLog(entry.id, {
        status: "skipped",
        retryable: false,
        failureReason: "CUSTOMER_OPTED_OUT",
      });
      continue;
    }

    if (provider === "twilio") {
      let config;
      try {
        config = getTwilioWhatsAppConfig();
      } catch {
        deferred++;
        continue;
      }
      if (recipient !== config.testRecipient || !(order.isTestOrder || order.paymentMode === "test")) {
        deferred++;
        continue;
      }

      let sessionOpen = sessionCache.get(recipient);
      if (sessionOpen === undefined) {
        try {
          sessionOpen = await hasActiveWhatsAppSession(recipient);
        } catch {
          sessionOpen = false;
        }
        sessionCache.set(recipient, sessionOpen);
      }
      if (!sessionOpen) {
        deferred++;
        continue;
      }
    }

    attempted++;
    const result = await retryWhatsAppNotification(entry.id);
    if (
      result.ok &&
      (result.finalStatus === "queued" ||
        result.finalStatus === "sent" ||
        result.finalStatus === "delivered" ||
        result.finalStatus === "read")
    ) {
      sent++;
    } else if (!result.ok && result.reason === "session_closed") {
      deferred++;
    }
  }

  return { attempted, sent, deferred };
}

export async function recordExplicitWhatsAppConsent(
  phone: string
): Promise<void> {
  const normalizedPhone = normalizeIndianWhatsAppPhone(phone);
  if (!normalizedPhone) return;
  try {
    await clearWhatsAppOptOut(normalizedPhone);
  } catch {
    console.error("WhatsApp consent preference could not be saved", {
      stage: "consent_persistence",
    });
  }
}
