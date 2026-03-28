import InlineSvgIllustration from "./InlineSvgIllustration.jsx";
import markup from "./step-illustration-3.svg?raw";

export default function StepIllustrationThree({ className = "" }) {
  return <InlineSvgIllustration markup={markup} className={className} />;
}
