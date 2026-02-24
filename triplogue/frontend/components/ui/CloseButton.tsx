// <CloseButton onClick={onClose}  label="close"/>
import IconButton from "@/components/ui/IconButton";
import { X } from "lucide-react";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof IconButton>, "icon" | "label">;

export default function CloseButton(props: Props) {
  return <IconButton icon={X} label="Close" {...props} />;
}
