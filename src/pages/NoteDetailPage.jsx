import { Link, useParams } from "react-router";

export default function NoteDetailPage({ section }) {
    const { id } = useParams();

    return (
        <>
            <h1>{section.title}</h1>
            <p>Note ID <code>{id}</code></p>
            <Link to={"/" + section.path}>Back to {section.title}</Link>
        </>
    );
}
