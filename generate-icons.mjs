
import sharp from "sharp";
import fs from "node:fs/promises";

const folder = "public/icons";

await fs.mkdir(folder, { recursive: true });

const wallet = `
  <rect
    x="41" y="56"
    width="110" height="84"
    rx="14"
    fill="none"
    stroke="white"
    stroke-width="8"
  />

  <path
    d="M45 57 L122 36 Q140 32 140 56"
    fill="none"
    stroke="white"
    stroke-width="8"
    stroke-linecap="round"
  />

  <rect
    x="112" y="84"
    width="47" height="32"
    rx="9"
    fill="white"
  />

  <circle
    cx="126" cy="100"
    r="5"
    fill="#059669"
  />
`;

const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="512" height="512"
     viewBox="0 0 192 192">

  <rect
    width="192" height="192"
    rx="36"
    fill="#059669"
  />

  ${wallet}

</svg>
`;

const maskableSvg = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="512" height="512"
     viewBox="0 0 192 192">

  <rect
    width="192" height="192"
    fill="#059669"
  />

  <g transform="translate(24 24) scale(0.75)">
    ${wallet}
  </g>

</svg>
`;

await fs.writeFile(`${folder}/icon.svg`, svg);

const sizes = [
  [192, "icon-192.png"],
  [512, "icon-512.png"],
  [180, "apple-touch-icon.png"]
];

for (const [size, filename] of sizes) {

  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png()
    .toFile(`${folder}/${filename}`);

  console.log(`Created ${filename}`);
}

await sharp(Buffer.from(maskableSvg))
  .resize(512, 512)
  .png()
  .toFile(`${folder}/maskable-512.png`);

console.log("Created maskable-512.png");
console.log("All FinTrack icons generated!");
