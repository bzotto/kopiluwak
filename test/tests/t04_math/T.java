public class T {
    public static void main(String[] args) {
        System.out.println(Math.abs(-7));
        System.out.println(Math.abs(-7.5));
        System.out.println(Math.pow(2.0, 10.0));
        System.out.println(Math.pow(2.0, 0.5));
        System.out.println(Math.sqrt(2.0));
        System.out.println(Math.sqrt(144.0));
        double r = Math.random();
        System.out.println(r >= 0.0 && r < 1.0);
        int die = (int) (Math.random() * 6) + 1;
        System.out.println(die >= 1 && die <= 6);
    }
}
