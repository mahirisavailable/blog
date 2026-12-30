import { notFound } from "next/navigation";
import { PostEditorForm } from "@/components/dashboard/PostEditorForm";
import {
  getAdminPostById,
  getCategories,
  getPostVersions,
  getTags,
} from "@/lib/data/queries";

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [post, categories, tags, versions] = await Promise.all([
    getAdminPostById(id),
    getCategories(),
    getTags(),
    getPostVersions(id),
  ]);

  if (!post) notFound();

  return (
    <PostEditorForm
      post={post}
      categories={categories}
      tags={tags}
      versions={versions}
    />
  );
}
