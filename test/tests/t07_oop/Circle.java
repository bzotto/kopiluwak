public class Circle extends Shape {
    public static final double PI = 3.14159;
    private double radius;
    public Circle(double r) { super("circle"); radius = r; }
    public double area() { return PI * radius * radius; }
}
