public class T {
    public static void main(String[] args) {
        Shape[] shapes = new Shape[2];
        shapes[0] = new Circle(1.0);
        shapes[1] = new Rect(3.0, 4.0);
        for (Shape s : shapes) {
            System.out.println(s.getName());
            System.out.println(s.area());
            System.out.println(s);
        }
        Sizable z = new Rect(5.0, 3.0);
        System.out.println(z.isBig());
        Object o = shapes[0];
        System.out.println(o.equals(shapes[0]));
        System.out.println(o.equals(shapes[1]));
    }
}
