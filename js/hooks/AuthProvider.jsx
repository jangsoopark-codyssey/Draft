import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { configurationError, supabase } from "../lib/supabase.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const observed = useRef({ session: null, generation: 0 });
    const signOutLocation = useRef(null);
    const [auth, setAuth] = useState(null);
    const getSession = useCallback((generation) => (
        observed.current.generation === generation ? observed.current.session : null
    ), []);

    useEffect(() => {
        if (!supabase) return;

        const { data } = supabase.auth.onAuthStateChange((event, session) => {
            const previous = observed.current;
            const changed = previous.session?.user.id !== session?.user.id;
            const signedOutAt = event === "SIGNED_OUT" ? signOutLocation.current : null;
            observed.current = { session, signedOutAt, generation: previous.generation + Number(changed) };
            setAuth(observed.current);
        });

        return () => {
            data.subscription.unsubscribe();
            observed.current = { session: null, generation: observed.current.generation + 1 };
        };
    }, []);

    async function signOut(locationKey) {
        signOutLocation.current = locationKey;
        try {
            const { error } = await supabase.auth.signOut({ scope: "local" });
            if (error) throw error;
        } finally {
            signOutLocation.current = null;
        }
    }

    return (
        <AuthContext.Provider value={{
            user: auth?.session?.user ?? null,
            generation: auth?.generation,
            getSession,
            signedOutAt: auth?.signedOutAt,
            signOut,
            loading: supabase !== null && auth === null,
            configurationError,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
