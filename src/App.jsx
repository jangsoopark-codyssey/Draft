import { Navigate, Route, Routes } from "react-router";
import AppLayout from "./components/AppLayout.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import NoteDetailPage from "./pages/NoteDetailPage.jsx";
import NoteListPage from "./pages/NoteListPage.jsx";
import { sections } from "./sections.js";

export default function App() {
    return (
        <Routes>
            <Route element={<AppLayout />}>
                <Route index element={<Navigate to="/notes" replace />} />
                {sections.map((section) => (
                    <Route key={section.path} path={section.path} caseSensitive>
                        <Route index element={<NoteListPage title={section.title} />} />
                        <Route path=":id" element={<NoteDetailPage section={section} />} />
                    </Route>
                ))}
                <Route path="*" element={<NotFoundPage />} />
            </Route>
        </Routes>
    );
}
