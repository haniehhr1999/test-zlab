export type BlogPost = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readMinutes: number;
  tags: string[];
};

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "tarahi-seh-bodi-mahsoolat",
    title: "طراحی سه بعدی محصولات",
    excerpt:
      "GLB چیست، برای چه به کار می‌آید، با کدام کتابخانه‌ها در وب نمایش داده می‌شود، و قابلیت‌های رایج ویور محصول کدام‌اند — با یک مثال از AMR در انتها.",
    date: "۱۴۰۴/۰۹/۱۴",
    readMinutes: 7,
    tags: ["GLB", "Three.js", "R3F", "WebGL"],
  },
];

export function getBlogBySlug(slug: string) {
  return BLOG_POSTS.find((post) => post.slug === slug);
}

export function getAllBlogSlugs() {
  return BLOG_POSTS.map((post) => post.slug);
}
