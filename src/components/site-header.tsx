import LearningNav from "./learning-nav";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/auth-actions";

export default async function SiteHeader() {
  const user = await getCurrentUser();
  return (
    <header className="academy-header">
      <div className="academy-wrap academy-bar">
        <Link href="/" className="academy-brand"><i aria-hidden="true">∿</i>ai-learn</Link>
        <LearningNav />
        <nav className="academy-account">
          {user ? <>
            <Link href="/review">错题本</Link><Link href="/me">{user.name}</Link>
            <form action={logoutAction}><button type="submit">退出</button></form>
          </> : <>
            <Link href="/login">登录</Link><Link className="academy-register" href="/register">免费注册</Link>
          </>}
        </nav>
      </div>
    </header>
  );
}
