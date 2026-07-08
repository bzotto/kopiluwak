public class T {
    public static void main(String[] args) {
        double x = 3.5;
        double y = x - 1.25;
        double z = x / y;
        double r = x % 2.0;
        double n = -y;
        System.out.println(x);
        System.out.println(y);
        System.out.println(z);
        System.out.println(r);
        System.out.println(n);
        if (x < y) { System.out.println("x<y"); } else { System.out.println("x>=y"); }
        if (z > 1.0 && z <= 2.0) { System.out.println("in range"); }
        double[] a = new double[4];
        a[0] = 1.5; a[1] = a[0] * 2.0; a[2] = a[1] - 0.25; a[3] = a[2] / 0.5;
        double sum = 0.0;
        for (double v : a) { sum += v; }
        System.out.println(sum);
        int truncated = (int) (sum + 0.5);
        System.out.println(truncated);
        double fromInt = (double) truncated;
        System.out.println(fromInt / 4.0);
        System.out.println(1.0 / 0.0);
        System.out.println(0.0 / 0.0);
    }
}
