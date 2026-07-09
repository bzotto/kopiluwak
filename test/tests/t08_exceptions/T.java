public class T {
    static int divide(int a, int b) { return a / b; }
    static void check(int v) {
        if (v < 0) { throw new IllegalArgumentException("negative: " + v); }
    }
    public static void main(String[] args) {
        try {
            System.out.println(divide(10, 0));
        } catch (ArithmeticException e) {
            System.out.println("caught arithmetic: " + e.getMessage());
        }
        try {
            String s = null;
            System.out.println(s.length());
        } catch (NullPointerException e) {
            System.out.println("caught npe");
        }
        try {
            int[] a = new int[3];
            a[5] = 1;
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("caught aioobe");
        } finally {
            System.out.println("finally ran");
        }
        try {
            check(-4);
        } catch (IllegalArgumentException e) {
            System.out.println("caught iae: " + e.getMessage());
        }
        System.out.println(divide(10, 2));
    }
}
