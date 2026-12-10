/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pins the project root so Next.js stops warning about other lockfiles higher up your disk.
  outputFileTracingRoot: process.cwd(),
};
export default nextConfig;
