import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookOpen, TrendingUp, Calendar, Award } from "lucide-react";
import { toast } from "sonner";

interface StudentData {
  usn: string;
  class: string;
  department: string;
}

interface Performance {
  id: number;
  subject: string;
  marks: number;
  attendance: number;
  remarks: string | null;
  created_at: string;
}

interface ClassInfo {
  id: string;
  name: string;
}

const StudentDashboard = () => {
  const [studentData, setStudentData] = useState<StudentData | null>(null);
  const [performance, setPerformance] = useState<Performance[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchStudentData();
  }, []);

  const fetchStudentData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch student info
      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("*")
        .eq("id", user.id)
        .single();

      if (studentError) throw studentError;
      setStudentData(student);

      // Fetch performance records
      const { data: performanceData, error: perfError } = await supabase
        .from("performance")
        .select("*")
        .eq("student_id", user.id)
        .order("created_at", { ascending: false });

      if (perfError) throw perfError;
      setPerformance(performanceData || []);

      // Fetch enrolled classes
      const { data: enrollments, error: enrollError } = await supabase
        .from("enrollments")
        .select("class_id, classes(id, name)")
        .eq("student_id", user.id);

      if (enrollError) throw enrollError;
      const classesData = enrollments?.map((e: any) => e.classes).filter(Boolean) || [];
      setClasses(classesData);

    } catch (error: any) {
      console.error("Error fetching student data:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setIsLoading(false);
    }
  };

  const calculateAverages = () => {
    if (performance.length === 0) return { avgMarks: 0, avgAttendance: 0 };
    
    const totalMarks = performance.reduce((sum, p) => sum + (p.marks || 0), 0);
    const totalAttendance = performance.reduce((sum, p) => sum + (p.attendance || 0), 0);
    
    return {
      avgMarks: Math.round(totalMarks / performance.length),
      avgAttendance: Math.round(totalAttendance / performance.length),
    };
  };

  const { avgMarks, avgAttendance } = calculateAverages();

  if (isLoading) {
    return (
      <DashboardLayout requiredRole="student">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout requiredRole="student">
      <div className="space-y-6">
        <div>
          <h2 className="text-3xl font-bold">Welcome back!</h2>
          <p className="text-muted-foreground">
            {studentData?.usn} • {studentData?.class} • {studentData?.department}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Average Marks</CardTitle>
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgMarks}%</div>
              <p className="text-xs text-muted-foreground">
                Across {performance.length} subjects
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Attendance</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{avgAttendance}%</div>
              <p className="text-xs text-muted-foreground">
                Overall attendance rate
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Enrolled Classes</CardTitle>
              <BookOpen className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{classes.length}</div>
              <p className="text-xs text-muted-foreground">
                Active courses
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Performance Records</CardTitle>
              <Award className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{performance.length}</div>
              <p className="text-xs text-muted-foreground">
                Total assessments
              </p>
            </CardContent>
          </Card>
        </div>

        {/* My Classes */}
        <Card>
          <CardHeader>
            <CardTitle>My Classes</CardTitle>
            <CardDescription>Your enrolled courses</CardDescription>
          </CardHeader>
          <CardContent>
            {classes.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No classes enrolled yet. Contact your administrator to enroll in classes.
              </p>
            ) : (
              <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
                {classes.map((cls) => (
                  <Card key={cls.id}>
                    <CardHeader>
                      <CardTitle className="text-lg">{cls.name}</CardTitle>
                    </CardHeader>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Performance Table */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Performance</CardTitle>
            <CardDescription>Your latest academic results</CardDescription>
          </CardHeader>
          <CardContent>
            {performance.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">
                No performance records yet.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Marks</TableHead>
                    <TableHead>Attendance</TableHead>
                    <TableHead>Remarks</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {performance.map((perf) => (
                    <TableRow key={perf.id}>
                      <TableCell className="font-medium">{perf.subject}</TableCell>
                      <TableCell>
                        <Badge variant={perf.marks >= 60 ? "default" : "destructive"}>
                          {perf.marks}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={perf.attendance >= 75 ? "default" : "destructive"}>
                          {perf.attendance}%
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {perf.remarks || "-"}
                      </TableCell>
                      <TableCell>
                        {new Date(perf.created_at).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default StudentDashboard;
