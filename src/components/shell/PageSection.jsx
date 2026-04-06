import React from "react";
import { Container } from "../ui/Container.jsx";

function cx(...classes) {
    return classes.filter(Boolean).join(" ");
}

export default function PageSection({
    title = "",
    subtitle = "",
    actions = null,
    size = "lg",
    className = "",
    children,
}) {
    return (
        <section className={cx("cbx-page-section", className)}>
            {(title || subtitle || actions) ? (
                <Container size={size} className="cbx-page-section__head">
                    <div className="cbx-page-section__copy">
                        {title ? <h2>{title}</h2> : null}
                        {subtitle ? <p>{subtitle}</p> : null}
                    </div>
                    {actions ? <div className="cbx-page-section__actions">{actions}</div> : null}
                </Container>
            ) : null}
            <Container size={size} className="cbx-page-section__body">
                {children}
            </Container>
        </section>
    );
}
