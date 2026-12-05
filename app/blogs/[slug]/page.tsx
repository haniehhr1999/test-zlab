import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  getAllBlogSlugs,
  getBlogBySlug,
} from "@/lib/blogs";
import { BlogShell } from "@/components/blogs/BlogShell";
import { ThreeDProductArticle } from "@/components/blogs/ThreeDProductArticle";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return getAllBlogSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogBySlug(slug);
  if (!post) return { title: "مقاله یافت نشد" };
  return {
    title: `${post.title} · ZLab`,
    description: post.excerpt,
  };
}

function ArticleBody({ slug }: { slug: string }) {
  if (slug === "tarahi-seh-bodi-mahsoolat") {
    return <ThreeDProductArticle />;
  }
  return null;
}

async function BlogPostContent({ params }: PageProps) {
  const { slug } = await params;
  const post = getBlogBySlug(slug);
  if (!post) notFound();

  return (
    <BlogShell eyebrow="مقاله آموزشی" title={post.title}>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {post.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-400"
            >
              {tag}
            </span>
          ))}
        </div>
        {slug === "tarahi-seh-bodi-mahsoolat" ? (
          <a
            href="/blogs/tarahi-seh-bodi-mahsoolat.pdf"
            download
            className="rounded-full border border-[#f27121]/40 bg-[#f27121]/15 px-3.5 py-1.5 text-sm text-[#ffb07a] transition hover:border-[#f27121]/70 hover:bg-[#f27121]/25 hover:text-white"
          >
            دانلود PDF
          </a>
        ) : null}
      </div>
      <ArticleBody slug={slug} />
    </BlogShell>
  );
}

export default function BlogPostPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh w-full items-center justify-center bg-[#0c1118] text-slate-400">
          در حال بارگذاری…
        </div>
      }
    >
      <BlogPostContent params={params} />
    </Suspense>
  );
}
