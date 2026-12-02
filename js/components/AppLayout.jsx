import { Link, Outlet, useMatch } from "react-router";
import { exploreSection, sections } from "../sections.js";

function SectionLink({ path, title }) {
    const listMatch = useMatch({ path, caseSensitive: true });
    const detailMatch = useMatch({ path: path + "/:id", caseSensitive: true });
    const editMatch = useMatch({ path: path + "/:id/edit", caseSensitive: true });
    const current = listMatch ? "page" : detailMatch || (path !== "trash" && editMatch) ? "location" : undefined;

    return (
        <Link className="sidebar-nav__item" to={"/" + path} aria-current={current}>
            {title}
        </Link>
    );
}

export default function AppLayout({ children }) {
    return (
        <div className="app-layout react-layout">
            <aside className="sidebar">
                <p className="logo">Draft</p>
                <Link className="new-note-button" to="/notes/new">+ New Note</Link>
                <nav className="sidebar-nav" aria-label="Notes sections">
                    {sections.map((section) => (
                        <SectionLink key={section.path} {...section} />
                    ))}
                    <SectionLink {...exploreSection} />
                    <SectionLink path="profile" title="Profile" />
                </nav>
            </aside>
            <main className="route-content">
                {children ?? <Outlet />}
            </main>
        </div>
    );
}
