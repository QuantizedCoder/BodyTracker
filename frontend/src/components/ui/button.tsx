import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out cursor-pointer select-none disabled:pointer-events-none disabled:opacity-55 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:shrink-0 active:scale-[0.97] motion-reduce:active:scale-100',
  {
    variants: {
      variant: {
        primary:
          'bg-gradient-to-br from-[var(--accent-gradient-from)] to-[var(--accent-gradient-to)] text-white shadow-sm hover:brightness-105 active:brightness-95',
        secondary:
          'bg-input text-body hover:bg-track border border-transparent',
        outline:
          'border border-input-border bg-card text-body hover:bg-input',
        ghost: 'text-muted-foreground hover:bg-input hover:text-body',
        destructive:
          'bg-destructive text-destructive-foreground hover:brightness-105 active:brightness-95',
        'destructive-outline':
          'border border-destructive/45 text-tone-bad-text bg-tone-bad-bg/40 hover:bg-tone-bad-bg',
      },
      size: {
        sm: 'h-8 px-3 text-xs [&_svg]:size-3.5',
        md: 'h-10 px-4 text-[13px] [&_svg]:size-4',
        lg: 'h-12 px-5 text-[15px] [&_svg]:size-4.5',
        icon: 'size-9 [&_svg]:size-4',
        'icon-sm': 'size-8 rounded-lg [&_svg]:size-3.5',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        disabled={disabled || loading}
        {...props}
      >
        {asChild ? (
          // Slot requires exactly one element child — no loading spinner here.
          children
        ) : (
          <>
            {loading && <Loader2 className="animate-spin" aria-hidden />}
            {children}
          </>
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';
