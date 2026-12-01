import { Navigate, Route, Routes } from "react-router";
import AppLayout from "./components/AppLayout.jsx";
import { NotesProvider } from "./hooks/NotesProvider.jsx";
import NewNotePage from "./pages/NewNotePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import NoteDetailPage from "./pages/NoteDetailPage.jsx";
import NoteListPage from "./pages/NoteListPage.jsx";
import { sections } from "./sections.js";

export default function App() {
    return (
        <NotesProvider>
            <Routes>
                <Route element={<AppLayout />}>
                    <Route index element={<Navigate to="/notes" replace />} />
                    {sections.map((section) => (
                        <Route
                            key={section.path}
                            path={section.path}
                            caseSensitive
                            element={<NoteListPage key={section.path} section={section} />}
                        >
                            {section.path === "notes" && (
                                <Route path="new" caseSensitive element={<NewNotePage />} />
                            )}
                            <Route path=":id" element={<NoteDetailPage section={section} />} />
                            {section.path !== "trash" && (
                                <Route
                                    path=":id/edit"
                                    caseSensitive
                                    element={<NoteDetailPage section={section} explicitEdit />}
                                />
                            )}
                        </Route>
                    ))}
                    <Route path="*" element={<NotFoundPage />} />
                </Route>
            </Routes>
        </NotesProvider>
    );
}
