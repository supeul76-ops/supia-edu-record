import type { MetadataRoute } from "next";

// 검색엔진(네이버, 구글 등)이 어떤 화면도 수집하지 못하게 막는다 (PRD 7번 ①).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/" },
  };
}
