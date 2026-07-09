public class T {
    public static void main(String[] args) {
        int x = 7;
        //  and  in literals force javac to pass them as bootstrap constants
        String weird = "ab" + x + "cd";
        System.out.println(weird.length());
        System.out.println(weird.indexOf("7"));
        String uni = "héllo→" + x + "日本";
        System.out.println(uni);
        String empty = "" + x + "";
        System.out.println(empty);
        Shape s = new Shape();
        System.out.println("obj=" + s + "|");
        String nullStr = null;
        System.out.println("n=" + nullStr);
        double d = 0.1 + 0.2;
        System.out.println("d=" + d);
        System.out.println("neg=" + (-0.0) + " inf=" + (1.0/0.0) + " nan=" + (0.0/0.0));
        char c = 'Q';
        byte b = -3;
        short sh = 1000;
        long l = -99L;
        float f = 1.5f;
        boolean z = false;
        System.out.println("" + c + b + sh + l + f + z);
    }
}
class Shape {
    public String toString() { return "shape!"; }
}
