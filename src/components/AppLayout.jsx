import { Link, Outlet, useMatch } from "react-router";
import { sections } from "../sections.js";

function SectionLink({ path, title }) {
    const listMatch = useMatch({ path, caseSensitive: true });
    const detailMatch = useMatch({ path: path + "/:id", caseSensitive: true });
    const current = listMatch ? "page" : detailMatch ? "location" : undefined;

    return (
        <Link className="sidebar-nav__item" to={"/" + path} aria-current={current}>
            {title}
        </Link>
    );
}

export default function AppLayout() {
    return (
        <div className="app-layout react-layout">
            <aside className="sidebar">
                <p className="logo">Draft</p>
                <nav className="sidebar-nav" aria-label="Notes sections">
                    {sections.map((section) => (
                        <SectionLink key={section.path} {...section} />
                    ))}
                </nav>
            </aside>
            <main className="route-content">
                <Outlet />
            </main>
        </div>
    );
}
