import { useLayoutEffect, useRef, useState } from "react";

export default function useNoteSubmission() {
    const mounted = useRef(false);
    const inFlight = useRef(false);
    const [pending, setPending] = useState(false);
    const [error, setError] = useState(null);

    useLayoutEffect(() => {
        mounted.current = true;
        return () => { mounted.current = false; };
    }, []);

    async function submit(operation, errorMessage, onSuccess) {
        if (inFlight.current) return;
        inFlight.current = true;
        setPending(true);
        setError(null);

        try {
            const result = await operation();
            if (mounted.current) onSuccess?.(result);
        } catch {
            if (mounted.current) setError(errorMessage);
        } finally {
            inFlight.current = false;
            if (mounted.current) setPending(false);
        }
    }

    return { pending, error, submit };
}
