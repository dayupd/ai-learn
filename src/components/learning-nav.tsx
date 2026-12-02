"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function LearningNav() {
  const path = usePathname();
  return <nav className="learning-nav" aria-label="学习导航">
    <Link className="academy-nav" aria-current={path === "/" || path.startsWith("/courses/") ? "page" : undefined} href="/">课程中心</Link>
    <Link className="academy-nav" aria-current={path === "/materials" ? "page" : undefined} href="/materials">资料伴学</Link>
  </nav>;
}
