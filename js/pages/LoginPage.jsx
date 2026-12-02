import { useState } from "react";
import { Navigate, useLocation } from "react-router";
import SessionLoading from "../components/SessionLoading.jsx";
import { useAuth } from "../hooks/AuthProvider.jsx";
import useNoteSubmission from "../hooks/useNoteSubmission.js";
import { supabase } from "../lib/supabase.js";

export default function LoginPage() {
    const { user, loading, configurationError } = useAuth();
    const { state } = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [validationError, setValidationError] = useState(null);
    const { pending, error, submit } = useNoteSubmission();

    if (user) {
        return <Navigate to={state?.returnTo ?? "/notes"} replace />;
    }

    function handleSubmit(event) {
        event.preventDefault();
        if (!event.currentTarget.elements.email.validity.valid || !password) {
            setValidationError("Enter a valid email address and password.");
            return;
        }
        setValidationError(null);
        void submit(async () => {
            const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
            if (error) throw error;
        }, "Could not sign in. Check your email and password and try again.");
    }

    return (
        <main className="account-page">
            <p className="logo">Draft</p>
            <h1>Login</h1>
            {configurationError && <p role="alert">{configurationError}</p>}
            {loading && <SessionLoading />}
            {!configurationError && !loading && (
                <form className="account-form" noValidate onSubmit={handleSubmit}>
                    <label>
                        Email
                        <input type="email" name="email" autoComplete="username" value={email}
                            onChange={(event) => setEmail(event.target.value)} required disabled={pending} />
                    </label>
                    <label>
                        Password
                        <input type="password" autoComplete="current-password" value={password}
                            onChange={(event) => setPassword(event.target.value)} required disabled={pending} />
                    </label>
                    {(validationError || error) && <p role="alert">{validationError || error}</p>}
                    {pending && <p role="status">Signing in…</p>}
                    <button className="editor-action-button" type="submit" disabled={pending}>Sign in</button>
                </form>
            )}
        </main>
    );
}
