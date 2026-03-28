import InlineSvgIllustration from "./InlineSvgIllustration.jsx";
import markup from "./step-illustration-1.svg?raw";

export default function StepIllustrationOne({ className = "" }) {
  return <InlineSvgIllustration markup={markup} className={className} />;
}
