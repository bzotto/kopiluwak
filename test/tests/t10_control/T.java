public class T {
    static int counter = 0;
    static int fib(int n) {
        counter++;
        if (n <= 1) { return n; }
        return fib(n - 1) + fib(n - 2);
    }
    public static void main(String[] args) {
        System.out.println(fib(10));
        System.out.println(counter);
        int evens = 0;
        for (int i = 0; i < 20; i++) {
            if (i % 2 == 0) { evens++; }
        }
        System.out.println(evens);
        int w = 1;
        while (w < 100) { w *= 3; }
        System.out.println(w);
        String result = "";
        outer:
        for (int i = 0; i < 3; i++) {
            for (int j = 0; j < 3; j++) {
                if (j > i) { continue outer; }
                if (i == 2 && j == 2) { break outer; }
                result += i + "" + j + " ";
            }
        }
        System.out.println(result);
        int day = 3;
        switch (day) {
            case 1: System.out.println("mon"); break;
            case 3: System.out.println("wed"); break;
            default: System.out.println("other");
        }
    }
}
