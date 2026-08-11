import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Props = React.ComponentProps<typeof Input> & { wrapperClassName?: string };

export function PasswordInput({ wrapperClassName, className, ...props }: Props) {
  const [show, setShow] = useState(false);

  return (
    <div className={cn("relative", wrapperClassName)}>
      <Input
        {...props}
        type={show ? "text" : "password"}
        dir="ltr"
        className={cn("pe-11", className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={show ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
        aria-pressed={show}
        onClick={() => setShow((v) => !v)}
        className="absolute end-1 top-1/2 size-9 -translate-y-1/2 text-muted-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </Button>
    </div>
  );
}
