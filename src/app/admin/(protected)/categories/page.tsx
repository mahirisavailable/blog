import { TaxonomyManager } from "@/components/dashboard/TaxonomyManager";
import { getCategories, getTags } from "@/lib/data/queries";

export default async function AdminCategoriesPage() {
  const [categories, tags] = await Promise.all([getCategories(), getTags()]);

  return (
    <div className="space-y-6">
      <header>
        <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent)]">
          {"/* Taxonomy */"}
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold text-[var(--text-primary)]">
          Categories &amp; Tags
        </h1>
      </header>
      <TaxonomyManager categories={categories} tags={tags} />
    </div>
  );
}
