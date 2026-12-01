import { Link } from "react-router";

export default function NotFoundPage() {
    return (
        <div className="not-found-page">
            <h1>Not Found</h1>
            <p>The requested page does not exist.</p>
            <Link to="/notes">Back to Notes</Link>
        </div>
    );
}
