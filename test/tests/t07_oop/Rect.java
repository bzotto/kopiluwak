public class Rect extends Shape implements Sizable {
    private double w;
    private double h;
    public Rect(double w, double h) { super("rect"); this.w = w; this.h = h; }
    public double area() { return w * h; }
    public boolean isBig() { return area() > 10.0; }
}
