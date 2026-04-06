import React from "react";
import { SearchX } from "lucide-react";
import Card from "./Card.jsx";

export default function StateEmpty({
    title = "Nothing here yet",
    description = "No records are available for this view right now.",
    action = null,
    icon: Icon = SearchX,
}) {
    return (
        <Card className="cbx-state-card cbx-state-card-empty">
            <div className="cbx-state-card__icon">
                <Icon size={20} aria-hidden="true" />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
            {action ? <div className="cbx-state-card__action">{action}</div> : null}
        </Card>
    );
}
