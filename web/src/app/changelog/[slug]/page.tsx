import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LinkArrow } from "@/components/pixel/link-arrow";
import { ChangelogEntry } from "@/features/changelog/entry";
import { ENTRIES } from "@/lib/changelog";

export const generateStaticParams = () => ENTRIES.map(({ slug }) => ({ slug }));

type Params = { params: Promise<{ slug: string }> };
const find = async ({ params }: Params) => {
  const { slug } = await params;
  return ENTRIES.find((e) => e.slug === slug);
};

export async function generateMetadata(at: Params): Promise<Metadata> {
  const e = await find(at);
  return e ? { title: e.title, description: e.summary } : {};
}

export default async function EntryPage(at: Params) {
  const e = await find(at);
  if (!e) notFound();
  return (
    <div className="px-wrap px-cl-page">
      <ChangelogEntry e={e} alone />
      <p className="px-meta">
        <Link href="/changelog">
          All changes
          <LinkArrow />
        </Link>
      </p>
    </div>
  );
}
