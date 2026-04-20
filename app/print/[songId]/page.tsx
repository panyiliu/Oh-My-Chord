import SongPrintShell from "@/components/chord-studio/SongPrintShell";

export default function PrintSongPage({
  params,
}: {
  params: { songId: string };
}) {
  return <SongPrintShell songId={params.songId} />;
}
