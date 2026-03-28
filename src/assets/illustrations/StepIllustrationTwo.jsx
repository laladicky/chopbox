import InlineSvgIllustration from "./InlineSvgIllustration.jsx";
import markup from "./step-illustration-2.svg?raw";

export default function StepIllustrationTwo({ className = "" }) {
  return <InlineSvgIllustration markup={markup} className={className} />;
}
