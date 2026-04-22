import SongPrintShell from "@/components/chord-studio/SongPrintShell";

export default async function PrintSongPage({
  params,
}: {
  params: Promise<{ songId: string }>;
}) {
  const { songId } = await params;
  return <SongPrintShell songId={songId} />;
}
