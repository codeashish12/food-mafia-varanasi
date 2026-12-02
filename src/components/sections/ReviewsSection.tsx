"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ExternalLink, MessageSquareReply, PenLine, Star } from "lucide-react";
import { RestaurantSettings, ReviewRecord } from "@/types/restaurant";
import { reviewSubmissionSchema } from "@/lib/validation";
import { useToast } from "@/components/providers/ToastProvider";
import { z } from "zod";

type ReviewFormValues = z.infer<typeof reviewSubmissionSchema>;

interface GooglePlaceReview {
  authorName: string;
  authorUrl?: string;
  rating: number;
  text: string;
  relativeTimeDescription: string;
}

export function ReviewsSection({
  settings,
  initialReviews,
}: {
  settings: RestaurantSettings;
  initialReviews: ReviewRecord[];
}) {
  const [submitting, setSubmitting] = useState(false);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);
  const [googleData, setGoogleData] = useState<{
    configured: boolean;
    rating: number;
    reviewCount: number;
    reviews: GooglePlaceReview[];
    placeUrl?: string;
    attribution?: string;
  } | null>(null);

  const { pushToast } = useToast();

  useEffect(() => {
    fetch("/api/google-places")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setGoogleData(data);
      })
      .catch(() => {});
  }, []);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSubmissionSchema),
    defaultValues: {
      reviewerName: "",
      rating: 5,
      visitType: "Dine-in",
      comment: "",
    },
  });

  const currentRating = watch("rating");

  const displayRating = googleData?.configured
    ? googleData.rating
    : settings.googleRating;
  const displayCount = googleData?.configured
    ? googleData.reviewCount
    : settings.googleReviewCount;
  const googleReviewsUrl =
    googleData?.placeUrl ||
    settings.googleReviewUrl ||
    "https://www.google.com/maps/search/?api=1&query=Food+Mafia+Pihu+Foods+Sigra+Varanasi";

  const onSubmit = async (values: ReviewFormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to submit feedback.");

      setSubmittedSuccess(true);
      reset();
      pushToast({
        type: "success",
        title: "Feedback Received",
        description:
          "Thank you! Your review has been sent to Food Mafia management.",
      });
    } catch (err) {
      pushToast({
        type: "error",
        title: "Submission Failed",
        description: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="relative border-t border-white/10 bg-obsidian py-24 sm:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Column: Official Google Rating + Permitted Reviews + Direct Reviews */}
          <div className="lg:col-span-7">
            <p className="font-editorial text-sm italic text-gold">
              Sigra, Varanasi Outlet Only • Verified Transparency
            </p>
            <h2 className="mt-2 font-display text-5xl font-extrabold tracking-tight text-cream uppercase sm:text-6xl">
              REAL PEOPLE.{" "}
              <span className="text-mafia-red">REAL EXPERIENCES.</span>
            </h2>

            {/* Google Rating Card */}
            <div className="mt-8 flex flex-col justify-between gap-6 border border-white/15 bg-charcoal p-6 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="font-display text-5xl font-extrabold text-cream">
                    {displayRating.toFixed(1)}
                  </span>
                  <span className="text-lg text-cream/50">/ 5.0</span>
                </div>
                <div className="mt-2 flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`h-4 w-4 ${
                        star <= Math.round(displayRating)
                          ? "fill-gold text-gold"
                          : "text-cream/25"
                      }`}
                    />
                  ))}
                  <span className="ml-2 text-xs font-semibold text-cream/80">
                    from {displayCount} Google reviews
                  </span>
                </div>
                <p className="mt-2 text-xs text-cream/55">
                  {googleData?.configured
                    ? googleData.attribution
                    : settings.ratingUpdatedLabel}
                </p>
              </div>

              <div className="flex flex-col gap-2.5 sm:items-end">
                <a
                  href={googleReviewsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center justify-center gap-2 border border-gold/40 bg-obsidian px-5 py-3 text-xs font-bold tracking-wider text-gold uppercase transition-colors hover:bg-gold hover:text-obsidian"
                >
                  <span>Read Reviews on Google</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href="#write-review-box"
                  className="inline-flex items-center justify-center gap-1.5 text-xs font-bold tracking-wider text-flame uppercase hover:underline"
                >
                  <PenLine className="h-3.5 w-3.5" /> Write a Review
                </a>
              </div>
            </div>

            {/* Permitted Google Places Reviews (when Places API configured) */}
            {googleData?.configured && googleData.reviews.length > 0 && (
              <div className="mt-6 space-y-4">
                <p className="text-xs font-bold tracking-[0.2em] text-gold uppercase">
                  Google Maps Reviews (Attributed via Google Places API)
                </p>
                {googleData.reviews.map((gr, idx) => (
                  <article
                    key={idx}
                    className="border border-white/10 bg-charcoal/70 p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        {gr.authorUrl ? (
                          <a
                            href={gr.authorUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-cream underline hover:text-gold"
                          >
                            {gr.authorName}
                          </a>
                        ) : (
                          <p className="font-semibold text-cream">
                            {gr.authorName}
                          </p>
                        )}
                        <p className="text-[11px] text-cream/50">
                          Google Review • {gr.relativeTimeDescription}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= gr.rating
                                ? "fill-gold text-gold"
                                : "text-cream/20"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {gr.text && (
                      <p className="mt-3 text-sm leading-relaxed text-cream/85">
                        &ldquo;{gr.text}&rdquo;
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}

            {/* Direct Approved Customer Feedback */}
            <div className="mt-8 space-y-4">
              {initialReviews.length === 0 ? (
                <div className="border border-white/10 bg-charcoal/50 p-6 text-sm leading-relaxed text-cream/70">
                  <p className="font-semibold text-cream">
                    Authentic Guest Experiences Only
                  </p>
                  <p className="mt-1 text-xs text-cream/55">
                    We never publish fabricated testimonials or mix reviews from
                    other Food Mafia outlets. Approved customer reviews and
                    management responses appear here directly.
                  </p>
                </div>
              ) : (
                initialReviews.map((review) => (
                  <article
                    key={review.id}
                    className="border border-white/10 bg-charcoal/70 p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-cream">
                          {review.reviewerName}
                        </p>
                        <p className="text-[11px] text-cream/50">
                          {review.visitType} •{" "}
                          {new Date(review.createdAt).toLocaleDateString(
                            "en-IN",
                            {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            }
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={`h-3.5 w-3.5 ${
                              n <= review.rating
                                ? "fill-gold text-gold"
                                : "text-cream/20"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-cream/85">
                      &ldquo;{review.comment}&rdquo;
                    </p>

                    {review.managementResponse && (
                      <div className="mt-4 border-l-2 border-flame bg-obsidian/70 p-3.5 text-xs">
                        <p className="flex items-center gap-1.5 font-bold tracking-wider text-flame uppercase">
                          <MessageSquareReply className="h-3.5 w-3.5" />
                          Response from Food Mafia Management
                        </p>
                        <p className="mt-1 leading-relaxed text-cream/80">
                          {review.managementResponse}
                        </p>
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </div>

          {/* Right Column: Write a Review Form */}
          <div id="write-review-box" className="lg:col-span-5">
            <div className="border border-white/15 bg-charcoal p-6 sm:p-8">
              <p className="text-xs font-bold tracking-[0.2em] text-gold uppercase">
                We Listen &amp; Improve
              </p>
              <h3 className="mt-2 font-display text-3xl font-bold tracking-wide text-cream uppercase">
                Write a Review
              </h3>
              <p className="mt-2 text-sm text-cream/65">
                Dined with us at Sigra or ordered delivery? Share your honest
                experience with our kitchen and hospitality team.
              </p>

              {submittedSuccess ? (
                <div className="mt-6 border border-emerald-500/35 bg-emerald-950/30 p-5 text-sm text-cream">
                  <p className="font-semibold text-emerald-400">
                    Feedback Submitted
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-cream/75">
                    Thank you! Our Sigra management team reviews every guest
                    submission before publishing.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedSuccess(false)}
                    className="mt-4 border border-white/20 px-4 py-2 text-xs font-bold tracking-wider uppercase hover:border-flame"
                  >
                    Submit Another Response
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(onSubmit)}
                  className="mt-6 space-y-4"
                >
                  <div>
                    <label className="mb-1 block text-xs text-cream/75">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      placeholder="Enter your name"
                      {...register("reviewerName")}
                      className="w-full border border-white/15 bg-obsidian px-3.5 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                    />
                    {errors.reviewerName && (
                      <p className="mt-1 text-xs text-mafia-red">
                        {errors.reviewerName.message}
                      </p>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="mb-1.5 block text-xs text-cream/75">
                        Your Rating *
                      </span>
                      <div className="flex items-center gap-1.5 border border-white/15 bg-obsidian px-3 py-2">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setValue("rating", n)}
                            aria-label={`Rate ${n} stars`}
                            className="p-0.5"
                          >
                            <Star
                              className={`h-5 w-5 transition-colors ${
                                n <= currentRating
                                  ? "fill-gold text-gold"
                                  : "text-cream/25 hover:text-cream/60"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs text-cream/75">
                        Experience Type
                      </label>
                      <select
                        {...register("visitType")}
                        className="w-full border border-white/15 bg-obsidian px-3 py-2.5 text-sm text-cream focus:border-flame focus:outline-none"
                      >
                        <option value="Dine-in">Dine-in</option>
                        <option value="Drive-through">Drive-through</option>
                        <option value="No-contact Delivery">
                          No-contact Delivery
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs text-cream/75">
                      Your Feedback *
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Share your honest thoughts on food, service, and ambience..."
                      {...register("comment")}
                      className="w-full border border-white/15 bg-obsidian px-3.5 py-2.5 text-sm text-cream placeholder:text-cream/35 focus:border-flame focus:outline-none"
                    />
                    {errors.comment && (
                      <p className="mt-1 text-xs text-mafia-red">
                        {errors.comment.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-mafia-red py-3.5 text-xs font-bold tracking-[0.18em] text-cream uppercase transition-colors hover:bg-flame disabled:opacity-50"
                  >
                    {submitting ? "Submitting..." : "Submit Review"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
