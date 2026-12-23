import { JsonLd } from "@/components/site/json-ld";
import { BoardPage } from "@/features/board/board-page";
import { siteLd } from "@/lib/structured-data";

export default function Home() {
  return (
    <>
      <JsonLd data={siteLd()} />
      <BoardPage board="github" />
    </>
  );
}
