/** @type {import('next').NextConfig} */
const nextConfig = {
  // 정적 내보내기: 로컬·어디서든 그대로 배포할 수 있는 정적 사이트로 빌드한다 (Vercel·정적 호스팅 모두 호환).
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
