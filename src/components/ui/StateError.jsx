import React from "react";
import { TriangleAlert } from "lucide-react";
import Card from "./Card.jsx";

export default function StateError({
    title = "Something went wrong",
    description = "Please retry or come back in a few moments.",
    action = null,
}) {
    return (
        <Card className="cbx-state-card cbx-state-card-error">
            <div className="cbx-state-card__icon is-danger">
                <TriangleAlert size={20} aria-hidden="true" />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            {action ? <div className="cbx-state-card__action">{action}</div> : null}
        </Card>
    );
}
