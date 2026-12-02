import { useMemo } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import SessionLoading from "./components/SessionLoading.jsx";
import AppLayout from "./components/AppLayout.jsx";
import { AuthProvider, useAuth } from "./hooks/AuthProvider.jsx";
import { NotesProvider } from "./hooks/NotesProvider.jsx";
import { supabase } from "./lib/supabase.js";
import { createSupabaseNoteRepository } from "./lib/supabaseNoteRepository.js";
import LoginPage from "./pages/LoginPage.jsx";
import NewNotePage from "./pages/NewNotePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import NoteDetailPage from "./pages/NoteDetailPage.jsx";
import NoteListPage from "./pages/NoteListPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import PublicNoteDetailPage from "./pages/PublicNoteDetailPage.jsx";
import { exploreSection, sections } from "./sections.js";

function ProtectedRoutes() {
    const { user, loading, configurationError, signedOutAt } = useAuth();
    const { pathname, search, hash, key } = useLocation();

    if (loading) return <main className="account-page"><SessionLoading /></main>;
    if (configurationError || !user) {
        const state = signedOutAt === key ? null : { returnTo: pathname + search + hash };
        return <Navigate to="/login" replace state={state} />;
    }

    return <Outlet />;
}

function NotFoundRoute() {
    const { user } = useAuth();
    return user ? <AppLayout><NotFoundPage /></AppLayout> : <NotFoundPage />;
}

function SessionNotes({ children }) {
    const { user, generation, getSession } = useAuth();
    const ownerId = user?.id;
    const repository = useMemo(() => ownerId
        ? createSupabaseNoteRepository(supabase, ownerId, () => getSession(generation))
        : null, [ownerId, generation, getSession]);

    return repository
        ? <NotesProvider key={generation} repository={repository}>{children}</NotesProvider>
        : children;
}

function AppRoutes() {
    return (
        <Routes>
            <Route index element={<Navigate to="/notes" replace />} />
            <Route path="login" element={<LoginPage />} />
            <Route element={<ProtectedRoutes />}>
                <Route element={<AppLayout />}>
                    <Route path="profile" element={<ProfilePage />} />
                    <Route path="explore" caseSensitive element={<NoteListPage section={exploreSection} />}>
                        <Route path=":id" element={<PublicNoteDetailPage />} />
                    </Route>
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
                </Route>
            </Route>
            <Route path="*" element={<NotFoundRoute />} />
        </Routes>
    );
}

export default function App() {
    return (
        <AuthProvider>
            <SessionNotes>
                <AppRoutes />
            </SessionNotes>
        </AuthProvider>
    );
}
