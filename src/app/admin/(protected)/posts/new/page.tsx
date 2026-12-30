import { PostEditorForm } from "@/components/dashboard/PostEditorForm";
import { getCategories, getTags } from "@/lib/data/queries";

export default async function NewPostPage() {
  const [categories, tags] = await Promise.all([getCategories(), getTags()]);

  return <PostEditorForm categories={categories} tags={tags} />;
}
