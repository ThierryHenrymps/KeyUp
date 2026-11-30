interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  fullWidth?: boolean;
}

export const Button = ({
  children,
  type = "button",
  fullWidth = false,
  ...props
}: ButtonProps) => {
  const classNames = [
    "btn",
    fullWidth ? "btn-block" : "",
    "btn-primary",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button type={type} className={classNames} {...props}>
      {children}
    </button>
  );
};