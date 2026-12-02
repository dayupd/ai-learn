import TutorStudio from "@/components/tutor-studio";
import { getCurrentUser } from "@/lib/auth";
import { isAiConfigured } from "@/lib/ai";

export const metadata = { title: "资料伴学" };

export default async function MaterialsPage() {
  const user = await getCurrentUser();
  return <main className="studio">
    <header className="studio-head">
      <div className="studio-symbol" aria-hidden="true">▤</div>
      <div><h1>资料伴学</h1><p>带上自己的 PDF，逐页讲解、提问和自测。</p></div>
    </header>
    <TutorStudio configured={isAiConfigured()} loggedIn={Boolean(user)} />
  </main>;
}
