import * as THREE from "three";

function createCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

export function createBunCrownTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  const grad = ctx.createRadialGradient(256, 200, 30, 256, 256, 280);
  grad.addColorStop(0, "#E4A052");
  grad.addColorStop(0.55, "#C77832");
  grad.addColorStop(0.88, "#9D531B");
  grad.addColorStop(1, "#72380E");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Organic baked crust speckles
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random() * 2.5 + 0.5;
    ctx.fillStyle =
      Math.random() > 0.5
        ? "rgba(255, 224, 175, 0.08)"
        : "rgba(95, 42, 8, 0.11)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPattyTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512);
  ctx.fillStyle = "#3E2014";
  ctx.fillRect(0, 0, 512, 512);

  // Coarse ground texture & spice flecks
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random() * 4 + 1;
    const tones = ["#29130B", "#522A1A", "#683722", "#1C0C06"];
    ctx.fillStyle = tones[i % tones.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Char-grill sear marks
  ctx.strokeStyle = "rgba(15, 6, 3, 0.65)";
  ctx.lineWidth = 18;
  for (let offset = -200; offset < 700; offset += 82) {
    ctx.beginPath();
    ctx.moveTo(offset, 0);
    ctx.lineTo(offset + 280, 512);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createLettuceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const grad = ctx.createRadialGradient(128, 128, 15, 128, 128, 130);
  grad.addColorStop(0, "#8FD14F");
  grad.addColorStop(0.5, "#59A82C");
  grad.addColorStop(1, "#2F6E17");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(215, 248, 175, 0.25)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + Math.cos(angle) * 125, 128 + Math.sin(angle) * 125);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createTomatoTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, "#E84A38");
  grad.addColorStop(0.75, "#C81D18");
  grad.addColorStop(1, "#8F0F0C");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Seed pockets
  ctx.fillStyle = "rgba(255, 215, 130, 0.6)";
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const dist = 54 + (i % 2) * 18;
    ctx.beginPath();
    ctx.ellipse(
      128 + Math.cos(angle) * dist,
      128 + Math.sin(angle) * dist,
      5,
      2.5,
      angle,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(64);
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255, 245, 230, 0.9)");
  grad.addColorStop(0.45, "rgba(255, 190, 130, 0.35)");
  grad.addColorStop(1, "rgba(255, 107, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createRotiTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256);
  ctx.fillStyle = "#D5AE76";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle =
      Math.random() > 0.35
        ? "rgba(92, 46, 15, 0.45)"
        : "rgba(40, 18, 5, 0.65)";
    ctx.beginPath();
    ctx.arc(
      Math.random() * 256,
      Math.random() * 256,
      Math.random() * 9 + 2,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
