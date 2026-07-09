public class T {
    public static void main(String[] args) {
        String s = new String("hello world");
        System.out.println(s.length());
        System.out.println(s.substring(6));
        System.out.println(s.substring(0, 5));
        System.out.println(s.indexOf("world"));
        System.out.println(s.indexOf("zebra"));
        System.out.println(s.equals("hello world"));
        System.out.println(s.equals("HELLO WORLD"));
        System.out.println("apple".compareTo("banana") < 0);
        System.out.println("pear".compareTo("pear"));
        String csv = "a,bb,ccc";
        String[] parts = csv.split(",");
        for (String p : parts) { System.out.println(p); }
        System.out.println(Integer.parseInt("-123") + 1);
        System.out.println(Double.parseDouble("3.25") * 2);
        System.out.println(Integer.MIN_VALUE);
        System.out.println(Integer.MAX_VALUE);
        System.out.println("quote:\" backslash:\\ done");
        System.out.println(s.substring(0, 5).equals("hello"));
        System.out.println(("prefix" + s.length()).indexOf("11"));
    }
}
