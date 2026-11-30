import { EditorWorkspace } from "@/components/editor/editor-workspace";

export default async function EditorDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditorWorkspace initialDocId={id} />;
}
