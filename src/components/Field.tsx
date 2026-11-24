/** 큰 글자 입력칸 (비밀번호는 '보기' 버튼 포함) */
import { useId, useState, type InputHTMLAttributes } from "react";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & { label: string; help?: string };

export default function Field({ label, help, type = "text", ...rest }: Props) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPw = type === "password";
  return (
    <div>
      <label htmlFor={id} className="font-bold text-[1.05rem] block mb-1.5">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type={isPw && show ? "text" : type}
          className="flex-1 min-w-0 rounded-2xl border-2 border-line bg-card px-4 text-[1.1rem] focus:border-primary"
          style={{ minHeight: "var(--tap)" }}
          aria-describedby={help ? `${id}-help` : undefined}
          {...rest}
        />
        {isPw && (
          <button type="button" className="btn-line !px-3 shrink-0" onClick={() => setShow((s) => !s)} aria-pressed={show} aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"}>
            {show ? "숨기기" : "보기"}
          </button>
        )}
      </div>
      {help && (
        <p id={`${id}-help`} className="text-muted text-[0.88rem] mt-1">
          {help}
        </p>
      )}
    </div>
  );
}
