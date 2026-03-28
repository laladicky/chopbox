import InlineSvgIllustration from "./InlineSvgIllustration.jsx";
import markup from "./hero-illustration.svg?raw";

export default function HeroIllustration({ className = "" }) {
  return <InlineSvgIllustration markup={markup} className={className} />;
}
