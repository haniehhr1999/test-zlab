import type { Metadata } from "next";
import Link from "next/link";
import { BLOG_POSTS } from "@/lib/blogs";
import { BlogShell } from "@/components/blogs/BlogShell";

export const metadata: Metadata = {
  title: "مقالات · ZLab",
  description:
    "مقالات آموزشی درباره طراحی سه‌بعدی محصولات، WebGL و انیمیشن تعاملی در ZLab",
};

export default function BlogsPage() {
  return (
    <BlogShell
      title="مقالات"
      subtitle="یادداشت‌های فنی درباره ساخت کاتالوگ سه‌بعدی محصولات و ابزارهایی که پشت صحنه استفاده شده‌اند."
    >
      <div className="space-y-4">
        {BLOG_POSTS.map((post) => (
          <Link
            key={post.slug}
            href={`/blogs/${post.slug}`}
            className="group block overflow-hidden rounded-2xl border border-white/10 bg-[#121820]/80 p-6 transition duration-300 hover:-translate-y-0.5 hover:border-white/25 hover:bg-[#161e28]"
          >
            <div
              aria-hidden
              className="mb-5 h-px w-full opacity-80"
              style={{
                background:
                  "linear-gradient(90deg, transparent, #f27121, transparent)",
              }}
            />
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <time>{post.date}</time>
              <span aria-hidden>·</span>
              <span>{post.readMinutes} دقیقه مطالعه</span>
            </div>
            <h2 className="mt-3 text-xl font-semibold text-white transition group-hover:text-[#ffb07a]">
              {post.title}
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">{post.excerpt}</p>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-400"
                >
                  {tag}
                </span>
              ))}
            </div>
            <p className="mt-5 text-sm font-medium text-[#f27121] transition group-hover:translate-x-[-2px]">
              خواندن مقاله ←
            </p>
          </Link>
        ))}
      </div>
    </BlogShell>
  );
}
