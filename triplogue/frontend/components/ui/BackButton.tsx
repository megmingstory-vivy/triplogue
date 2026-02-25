import IconButton from "@/components/ui/IconButton";
import { ArrowLeft } from "lucide-react";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof IconButton>, "icon" | "label">;

export default function BackButton(props: Props) {
  return <IconButton icon={ArrowLeft} label="Back" {...props} />;
}
