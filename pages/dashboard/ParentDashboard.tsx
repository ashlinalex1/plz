import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { UserPlus, TrendingUp, Calendar } from "lucide-react";
import { toast } from "sonner";

interface LinkedStudent {
  id: string;
  usn: string;
  class: string;
  department: string;
  full_name: string;
}

interface Performance {
  id: number;
  subject: string;
  marks: number;
  attendance: number;
  remarks: string | null;
  created_at: string;
}

const ParentDashboard = () => {
  const [linkedStudents, setLinkedStudents] = useState<LinkedStudent[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<LinkedStudent | null>(null);
  const [performance, setPerformance] = useState<Performance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [linkUSN, setLinkUSN] = useState("");
  const [isLinking, setIsLinking] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    fetchLinkedStudents();
  }, []);

  useEffect(() => {
    if (selectedStudent) {
      fetchStudentPerformance(selectedStudent.id);
    }
  }, [selectedStudent]);

  const fetchLinkedStudents = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: links, error } = await supabase
        .from("parent_student")
        .select(`
          student_id,
          students (
            id,
            usn,
            class,
            department,
            profiles (full_name)
          )
        `)
        .eq("parent_id", user.id);

      if (error) throw error;

      const studentsData = links?.map((link: any) => ({
        id: link.students.id,
        usn: link.students.usn,
        class: link.students.class,
        department: link.students.department,
        full_name: link.students.profiles?.full_name || "Unknown",
      })) || [];

      setLinkedStudents(studentsData);
      if (studentsData.length > 0 && !selectedStudent) {
        setSelectedStudent(studentsData[0]);
      }
    } catch (error: any) {
      console.error("Error fetching linked students:", error);
      toast.error("Failed to load linked students");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStudentPerformance = async (studentId: string) => {
    try {
      const { data, error } = await supabase
        .from("performance")
        .select("*")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setPerformance(data || []);
    } catch (error: any) {
      console.error("Error fetching performance:", error);
      toast.error("Failed to load performance data");
    }
  };

  const handleLinkStudent = async () => {
    if (!linkUSN.trim()) {
      toast.error("Please enter a USN");
      return;
    }

    setIsLinking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Find student by USN
      const { data: student, error: studentError } = await supabase
        .from("students")
        .select("id")
        .eq("usn", linkUSN.trim())
        .single();

      if (studentError || !student) {
        toast.error("Student not found with that USN");
        return;
      }

      // Link parent to student
      const { error: linkError } = await supabase
        .from("parent_student")
        .insert({
          parent_id: user.id,
          student_id: student.id,
        });

      if (linkError) {
        if (linkError.code === "23505") {
          toast.error("This student is already linked to your account");
        } else {
          throw linkError;
        }
        return;
      }

      toast.success("Student linked successfully!");
      setDialogOpen(false);
      setLinkUSN("");
      fetchLinkedStudents();
    } catch (error: any) {
      console.error("Error linking student:", error);
      toast.error("Failed to link student");
    } finally {
      setIsLinking(false);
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
      <DashboardLayout requiredRole="parent">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout requiredRole="parent">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold">Parent Dashboard</h2>
            <p className="text-muted-foreground">Monitor your child's academic progress</p>
          </div>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button>
                <UserPlus className="w-4 h-4 mr-2" />
                Link Student
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Link Student</DialogTitle>
                <DialogDescription>
                  Enter the student's USN to link them to your account
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="usn">Student USN</Label>
                  <Input
                    id="usn"
                    placeholder="e.g., 1AB21CS001"
                    value={linkUSN}
                    onChange={(e) => setLinkUSN(e.target.value)}
                    disabled={isLinking}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  onClick={handleLinkStudent}
                  disabled={isLinking}
                >
                  {isLinking ? "Linking..." : "Link Student"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {linkedStudents.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <UserPlus className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">No Students Linked</h3>
              <p className="text-muted-foreground mb-4 text-center">
                Link a student using their USN to start monitoring their progress
              </p>
              <Button onClick={() => setDialogOpen(true)}>
                <UserPlus className="w-4 h-4 mr-2" />
                Link Student
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Student Selector */}
            <div className="flex gap-2 overflow-x-auto pb-2">
              {linkedStudents.map((student) => (
                <Button
                  key={student.id}
                  variant={selectedStudent?.id === student.id ? "default" : "outline"}
                  onClick={() => setSelectedStudent(student)}
                  className="whitespace-nowrap"
                >
                  {student.full_name} ({student.usn})
                </Button>
              ))}
            </div>

            {selectedStudent && (
              <>
                {/* Student Info Card */}
                <Card>
                  <CardHeader>
                    <CardTitle>{selectedStudent.full_name}</CardTitle>
                    <CardDescription>
                      {selectedStudent.usn} • {selectedStudent.class} • {selectedStudent.department}
                    </CardDescription>
                  </CardHeader>
                </Card>

                {/* Stats Cards */}
                <div className="grid gap-4 md:grid-cols-2">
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
                </div>

                {/* Performance Table */}
                <Card>
                  <CardHeader>
                    <CardTitle>Performance Records</CardTitle>
                    <CardDescription>Academic performance history</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {performance.length === 0 ? (
                      <p className="text-center text-muted-foreground py-8">
                        No performance records available yet.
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
              </>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentDashboard;
