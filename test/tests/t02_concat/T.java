public class T {
    public static void main(String[] args) {
        int i = 42;
        double d = 2.5;
        boolean b = true;
        char c = 'x';
        String s = "str";
        Object o = null;
        System.out.println("i=" + i);
        System.out.println("d=" + d);
        System.out.println("b=" + b + ", c=" + c);
        System.out.println(s + "!" + s);
        System.out.println("o=" + o);
        System.out.println("sum=" + (i + 1) + " and " + (d * 2.0));
        String t = "";
        for (int k = 0; k < 3; k++) { t = t + k + ","; }
        System.out.println(t);
        System.out.println(i + "" + i);
        long l = 123456789012345L;
        System.out.println("l=" + l);
    }
}
