import React from "react";
import { Loader2 } from "lucide-react";
import Card from "./Card.jsx";

export default function StateLoading({ title = "Loading", description = "Fetching latest data..." }) {
    return (
        <Card className="cbx-state-card cbx-state-card-loading">
            <div className="cbx-state-card__icon is-spinning">
                <Loader2 size={20} aria-hidden="true" />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
        </Card>
    );
}
